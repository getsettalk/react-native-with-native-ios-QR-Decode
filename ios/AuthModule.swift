//
//  AuthModule.swift
//  AweREACT
//
//  Created by Rajesh Kumar on 22/09/25.
//

import Foundation
import UIKit
import React

@objc(AuthModule)
class AuthModule:NSObject{
  
  @objc func openLoginScreen(){
    DispatchQueue.main.async {
      if let rootView = UIApplication.shared.keyWindow?.rootViewController{
        let viewController = LoginViewController()
        rootView.present(viewController, animated: true, completion: nil)
      }
    }
    
  }
  
  @objc func openSignUpScreen(){
    DispatchQueue.main.async {
      if let rootView = UIApplication.shared.keyWindow?.rootViewController{
        let viewController = SignUpViewController()
        rootView.present(viewController, animated: true, completion: nil)
      }
    }
    
  }
  
  @objc static func requireMainQueueSetup()->Bool{
    return true
  }
  
}
