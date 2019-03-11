<?php

defined('BASEPATH') OR exit('No direct script access allowed');


class Index extends My_Controller {

	public function __construct() {
    parent::__construct();
    $this->load->model('Main_model');
   
  }

	public function home() {
		// $this->header($this->site_name." | Free and Easy to use football/soccer data API ");
    $data['nextUrl'] = 'signin';
    $session_data = array('nextUrl'=>'signin');
    $this->session->set_userdata($session_data);
		$this->load->view('index', $data);
		// $this->load->view('footer');
	}
	
	public function contact() {
		$this->header($this->site_name." | Contact Us ");
		$this->load->view('contact');
		$this->load->view('footer');
	}

  public function docs() {
    $this->header($this->site_name." | Easy Football API Documentation ");
    $this->load->view('docs');
    $this->load->view('footer');
  }


	public function coverage() {
		$data['competitions'] = $this->Main_model->get_competitions();
		$data['free'] = $this->db->query('SELECT pc_com_id FROM plan_competitions WHERE pc_plan ="FREE"')->result();
		$data['standard'] = $this->db->get_where('plan_competitions', array('pc_plan'=>'STANDARD'))->result();
		$this->header($this->site_name." | competitions Covered");
		$this->load->view('coverage', $data);
		$this->load->view('footer');
	}

	public function signin() {
		$this->load->helper('form');
	    $this->load->library('form_validation');
	 $email = $this->input->post('message', true);
    $this->form_validation->set_rules('message', 'Email', 'valid_email|required');
	    if ($this->form_validation->run() === FALSE)
	    {   
    		 
        $data = array("email"=>"Oh oh, that does not look like an email to me, wanna try again?");   
         echo json_encode($data);
	    }
    	else {
    			$email = $this->input->post('message', true);
			    // $password = hash('ripemd128', $this->input->post('siPswd', true));

			    $query = $this->db->get_where('users', array('user_email' => $email));

			    $result = $query->result();

			    if($result) {
				$this->session->set_userdata(array('nextUrl'=>'login'));
				echo "true";
			  } 
			    else { 
            $data = array("feedback"=>[
              "s"=>"Looks like your first time here huh, cos the email '$email' is not in my records.", 
              "b" => "If you made a mistake entering the email address simply reply with 'edit' (without the qoutes).", 
              "c" => "If this is your first time or you want to create a new account, simply reply with 'yes' (without quotes) and I will create a new account for you. "],
              "nextUrl"=>"register"
            );
            echo  json_encode($data);
          }
    		}
	    }

	public function register(){
	    $this->load->helper('form');
	    $this->load->library('form_validation');

	    // $data['title'] = 'Create a news item';

	    $this->form_validation->set_rules('suEmail', 'Email', 'required|valid_email|is_unique[users.user_email]',
			array('is_unique' => 'This  %s is already registered, Please signin instead!')
			);
	    $this->form_validation->set_rules('suName', 'Name', 'required');
	    $this->form_validation->set_rules('suPswd', 'Password', 'required');

	    if ($this->form_validation->run() === FALSE)
	    {
	        
    		echo "Please Reply with Edit";

	    }
	    else
	    {
		    $name = $this->input->post('suName', true);
		    $email = $this->input->post('suEmail', true);
		    $password = hash('ripemd128', $this->input->post('suPswd', true));
		    $this->load->helper('string');
		    $this->load->library('email');
		    $this->load->library('user_agent');       
			$code = random_string('alnum', 8);
		     $subject = $name.' Verify Your Easy Football API Account ';
  $from_name = 'Timchosen From EFA';
          // Get full html:
          
  $body = <<<DBD
    <!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
    <html style="width:100%;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;padding:0;Margin:0;">
     <head> 
      <meta charset="UTF-8"> 
      <meta content="width=device-width, initial-scale=1" name="viewport"> 
      <meta content="telephone=no" name="format-detection"> 
      <title>timchosen@gmail.com</title> 
      <!--[if (mso 16)]>
        <style type="text/css">
        a {text-decoration: none;}
        </style>
        <![endif]--> 
      <!--[if gte mso 9]><style>sup { font-size: 100% !important; }</style><![endif]--> 
      <style type="text/css">
    @media only screen and (max-width:600px) {p, ul li, ol li, a { font-size:16px!important; line-height:150%!important } h1 { font-size:30px!important; text-align:center; line-height:120%!important } h2 { font-size:26px!important; text-align:center; line-height:120%!important } h3 { font-size:20px!important; text-align:center; line-height:120%!important } .es-menu td a { font-size:16px!important } .es-header-body p, .es-header-body ul li, .es-header-body ol li, .es-header-body a { font-size:16px!important } .es-footer-body p, .es-footer-body ul li, .es-footer-body ol li, .es-footer-body a { font-size:16px!important } .es-infoblock p, .es-infoblock ul li, .es-infoblock ol li, .es-infoblock a { font-size:12px!important } *[class="gmail-fix"] { display:none!important } .es-m-txt-c { text-align:center!important } .es-m-txt-r { text-align:right!important } .es-m-txt-l { text-align:left!important } .es-m-txt-r img, .es-m-txt-c img, .es-m-txt-l img { display:inline!important } .es-button-border { display:block!important } a.es-button { font-size:20px!important; display:block!important; border-width:10px 0px 10px 0px!important } .es-btn-fw { border-width:10px 0px!important; text-align:center!important } .es-adaptive table, .es-btn-fw, .es-btn-fw-brdr, .es-left, .es-right { width:100%!important } .es-content table, .es-header table, .es-footer table, .es-content, .es-footer, .es-header { width:100%!important; max-width:600px!important } .es-adapt-td { display:block!important; width:100%!important } .adapt-img { width:100%!important; height:auto!important } .es-m-p0 { padding:0px!important } .es-m-p0r { padding-right:0px!important } .es-m-p0l { padding-left:0px!important } .es-m-p0t { padding-top:0px!important } .es-m-p0b { padding-bottom:0!important } .es-m-p20b { padding-bottom:20px!important } .es-mobile-hidden, .es-hidden { display:none!important } .es-desk-hidden { display:table-row!important; width:auto!important; overflow:visible!important; float:none!important; max-height:inherit!important; line-height:inherit!important } .es-desk-menu-hidden { display:table-cell!important } table.es-table-not-adapt, .esd-block-html table { width:auto!important } table.es-social td { display:inline-block!important } table.es-social { display:inline-block!important } }
    #outlook a {
      padding:0;
    }
    .ExternalClass {
      width:100%;
    }
    .ExternalClass,
    .ExternalClass p,
    .ExternalClass span,
    .ExternalClass font,
    .ExternalClass td,
    .ExternalClass div {
      line-height:100%;
    }
    .es-button {
      mso-style-priority:100!important;
      text-decoration:none!important;
    }
    a[x-apple-data-detectors] {
      color:inherit!important;
      text-decoration:none!important;
      font-size:inherit!important;
      font-family:inherit!important;
      font-weight:inherit!important;
      line-height:inherit!important;
    }
    .es-desk-hidden {
      display:none;
      float:left;
      overflow:hidden;
      width:0;
      max-height:0;
      line-height:0;
      mso-hide:all;
    }
    </style> 
     </head> 
     <body style="width:100%;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;padding:0;Margin:0;"> 
      <div class="es-wrapper-color" style="background-color:#CCCCCC;"> 
       <!--[if gte mso 9]>
          <v:background xmlns:v="urn:schemas-microsoft-com:vml" fill="t">
            <v:fill type="tile" color="#cccccc"></v:fill>
          </v:background>
        <![endif]--> 
       <table class="es-wrapper" width="100%" cellspacing="0" cellpadding="0" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;padding:0;Margin:0;width:100%;height:100%;background-repeat:repeat;background-position:center top;"> 
         <tr style="border-collapse:collapse;"> 
          <td valign="top" style="padding:0;Margin:0;"> 
           <table class="es-content" cellspacing="0" cellpadding="0" align="center" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;table-layout:fixed !important;width:100%;"> 
             <tr style="border-collapse:collapse;"> 
              <td class="es-adaptive" align="center" style="padding:0;Margin:0;"> 
               <table class="es-content-body" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;background-color:#EFEFEF;" width="600" cellspacing="0" cellpadding="0" bgcolor="#efefef" align="center"> 
                 <tr style="border-collapse:collapse;"> 
                  <td align="left" style="Margin:0;padding-top:10px;padding-bottom:10px;padding-left:40px;padding-right:40px;"> 
                   <!--[if mso]><table width="520" cellpadding="0" cellspacing="0"><tr><td width="250" valign="top"><![endif]--> 
                   <table class="es-left" cellspacing="0" cellpadding="0" align="left" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;float:left;"> 
                     <tr style="border-collapse:collapse;"> 
                      <td width="250" align="left" style="padding:0;Margin:0;"> 
                       <table width="100%" cellspacing="0" cellpadding="0" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;"> 
                         <tr style="border-collapse:collapse;"> 
                          <td class="es-infoblock" align="left" style="padding:0;Margin:0;line-height:14px;font-size:12px;color:#CCCCCC;"> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:12px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:14px;color:#CCCCCC;">Verify your Easy Football API account<br></p> </td> 
                         </tr> 
                       </table> </td> 
                     </tr> 
                   </table> 
                   <!--[if mso]></td><td width="20"></td><td width="250" valign="top"><![endif]--> 
                   <table class="es-right" cellspacing="0" cellpadding="0" align="right" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;float:right;"> 
                     <tr style="border-collapse:collapse;"> 
                      <td width="250" align="left" style="padding:0;Margin:0;"> 
                       <table width="100%" cellspacing="0" cellpadding="0" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;"> 
                         <tr style="border-collapse:collapse;"> 
                          <td class="es-infoblock" align="right" style="padding:0;Margin:0;line-height:14px;font-size:12px;color:#CCCCCC;"> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:12px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:14px;color:#CCCCCC;"> </p> </td> 
                         </tr> 
                       </table> </td> 
                     </tr> 
                   </table> 
                   <!--[if mso]></td></tr></table><![endif]--> </td> 
                 </tr> 
               </table> </td> 
             </tr> 
           </table> 
           <table class="es-header" cellspacing="0" cellpadding="0" align="center" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;table-layout:fixed !important;width:100%;background-color:transparent;background-repeat:repeat;background-position:center top;"> 
             <tr style="border-collapse:collapse;"> 
              <td class="es-adaptive" align="center" style="padding:0;Margin:0;"> 
               <table class="es-header-body" width="600" cellspacing="0" cellpadding="0" align="center" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;background-color:#FFFFFF;"> 
                 <tr style="border-collapse:collapse;"> 
                  <td align="left" style="Margin:0;padding-top:20px;padding-bottom:20px;padding-left:40px;padding-right:40px;"> 
                   <table width="100%" cellspacing="0" cellpadding="0" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;"> 
                     <tr style="border-collapse:collapse;"> 
                      <td width="520" valign="top" align="center" style="padding:0;Margin:0;"> 
                       <table width="100%" cellspacing="0" cellpadding="0" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;"> 
                         <tr style="border-collapse:collapse;"> 
                          <td class="es-m-p0l" align="center" style="padding:0;Margin:0;"> <img src="https://easyfootballapi.com/assets/img/logo@2x.png" alt="Smart home logo" title="Smart home logo" style="display:block;border:0;outline:none;text-decoration:none;-ms-interpolation-mode:bicubic;" width="118"></td> 
                         </tr> 
                       </table> </td> 
                     </tr> 
                   </table> </td> 
                 </tr> 
               </table> </td> 
             </tr> 
           </table> 
           <table class="es-content" cellspacing="0" cellpadding="0" align="center" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;table-layout:fixed !important;width:100%;"> 
             <tr style="border-collapse:collapse;"> 
              <td align="center" style="padding:0;Margin:0;"> 
               <table class="es-content-body" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;background-color:#FFFFFF;" width="600" cellspacing="0" cellpadding="0" bgcolor="#ffffff" align="center"> 
                 <tr style="border-collapse:collapse;"> 
                  <td align="left" style="Margin:0;padding-top:20px;padding-bottom:20px;padding-left:40px;padding-right:40px;"> 
                   <table width="100%" cellspacing="0" cellpadding="0" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;"> 
                     <tr style="border-collapse:collapse;"> 
                      <td width="520" valign="top" align="center" style="padding:0;Margin:0;"> 
                       <table width="100%" cellspacing="0" cellpadding="0" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;"> 
                         <tr style="border-collapse:collapse;"> 
                          <td align="left" style="padding:0;Margin:0;"> <h2 style="Margin:0;line-height:29px;mso-line-height-rule:exactly;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;font-size:24px;font-style:normal;font-weight:normal;color:#3A832E;">Verify your Easy Football API account<br></h2> </td> 
                         </tr> 
                         <tr style="border-collapse:collapse;"> 
                          <td align="left" style="padding:0;Margin:0;padding-bottom:10px;"> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><span style="font-size:16px;line-height:24px;"></span><br></p><p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><span style="font-size:16px;line-height:24px;">Hi, $name,</span></p> </td> 
                         </tr> 
                         <tr style="border-collapse:collapse;"> 
                          <td align="left" style="padding:0;Margin:0;"> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;">I am are super excited you decided to signup for Easy Football API even as we are still in our beta testing stage.This means a whole lot to me and the whole EFA Team.</p><p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><br></p><p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;">Please <a target="_blank" href="https://easyfootballapi.com/verify" style="-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;font-size:14px;text-decoration:underline;color:#3A8320;">click here</a>&nbsp; and use the code:<strong> $code </strong>to verify your account; or visit https://easyfootballapi.com/verify in your browser and enter the code to verify.</p><p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><br></p><p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;">After you have activated your account you can start using the API key that will be sent to you to access our API. You can also Login to your Dashboard to access your API Key at anytime.</p> </td> 
                         </tr> 
                         <tr style="border-collapse:collapse;"> 
                          <td bgcolor="transparent" align="center" style="padding:0;Margin:0;padding-top:20px;padding-bottom:20px;"> <span class="es-button-border" style="border-style:solid;border-color:#4A7EB0;background:#3A832E none repeat scroll 0% 0%;border-width:0px;display:inline-block;border-radius:32px;width:auto;"> <a href="https://easyfootballapi.com/verify" class="es-button" target="_blank" style="mso-style-priority:100 !important;text-decoration:none;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-family:arial, 'helvetica neue', helvetica, sans-serif;font-size:18px;color:#FFFFFF;border-style:solid;border-color:#3A832E;border-width:10px 20px;display:inline-block;background:#3A832E none repeat scroll 0% 0%;border-radius:32px;font-weight:normal;font-style:normal;line-height:22px;width:auto;text-align:center;">Verify Email</a> </span> </td> 
                         </tr> 
                       </table> </td> 
                     </tr> 
                     <tr style="border-collapse:collapse;"> 
                      <td class="es-m-p0r es-m-p20b" width="520" align="center" style="padding:0;Margin:0;"> 
                       <table width="100%" cellspacing="0" cellpadding="0" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;"> 
                         <tr style="border-collapse:collapse;"> 
                          <td bgcolor="transparent" align="left" style="padding:10px;Margin:0;"> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;">You can follow and keep up with the latest updates by following me on my social channels</p> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><a target="_blank" href="https://twitter.com/timchosen" style="-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;font-size:14px;text-decoration:underline;color:#38761D;">Twitter</a></p> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><a target="_blank" href="https://linkedin.com/in/timchosen" style="-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;font-size:14px;text-decoration:underline;color:#38761D;">LinkedIn</a><br></p> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><a target="_blank" href="https://skype.com/timchosen" style="-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;font-size:14px;text-decoration:underline;color:#38761D;">Skype @timchosen</a></p> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><a target="_blank" href="https://t.me/timchosen" style="-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;font-size:14px;text-decoration:underline;color:#38761D;">Telegram</a></p> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><br></p> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;">Warmest Regards</p> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;">Timchosen</p> </td> 
                         </tr> 
                       </table> </td> 
                     </tr> 
                   </table> </td> 
                 </tr> 
               </table> </td> 
             </tr> 
           </table> </td> 
         </tr> 
       </table> 
      </div>  
     </body>
    </html>
DBD;
       

		    $ua = $this->agent->platform();
		    $user_lang = "others";
		    if ($this->agent->accept_lang('en'))
			{
			     $user_lang = "en";
			}

			if ($this->agent->accept_lang('de'))
			{
			     $user_lang = "de";
			}

			if ($this->agent->accept_lang('fr'))
			{
			     $user_lang = "fr";
			}

			    if ($this->agent->accept_lang('ru'))
			{
			     $user_lang = "ru";
			}

		    $creted_at = date('Y-m-d H:i:s');

		      //return $this->email->print_debugger();
		          $data = array('user_name' => $name, 'user_email' => $email, 'user_agent' => $ua, 'user_pswd' => $password, 'user_status'=>'0', 'user_key'=>$code, 'user_lang'=>$user_lang, 'created_at'=>$creted_at);
		          $q = $this->db->insert('users', $data);
		    if($q) {

		      $this->email->from('robot@easyfootabllapi.com', 'Timchosen From EFA');
          $this->email->to($email);
          // $this->email->cc('another@another-example.com');
          // $this->email->bcc('them@their-example.com');

          $this->email->subject($subject);
          $this->email->message($body);
          $this->email->set_mailtype('html');
          $this->email->send();
		      $session_data = array('email' => $email, 'loggedin' => TRUE, 'name' => $name);
				$this->session->set_userdata($session_data);
				echo "true";
			}   
		} 

	}//end functon



public function logout() {

		$data = array('email', 'loggedin');
		$this->session->unset_userdata($data);

		redirect('home');
	}



	public function check_captcha_match($captcha)
		{
		  //$expiration = time()-7200; // Two hour limit
		  $cap=$this->session->userdata('cts');
		  if($captcha == $cap)
		  {
		   return TRUE;
		  }else{
		  	 $this->form_validation->set_message('check_captcha_match', 'The %s does not match');
		  	 return FALSE;
		  }
		}
    

	public function forgot_password() {
		$this->load->helper('form');
	    $this->load->library('form_validation');
	    $this->form_validation->set_rules('rEmail', 'Email', 'required');
	    if ($this->form_validation->run() === FALSE)
	    {   
    		echo "<div class='alert alert-danger'>".validation_errors()."</div>";
	        
	    }
    	else {
    			$email = $this->input->post('rEmail', true);
			    $query = $this->db->get_where('users', array('user_email' => $email));
			    $result = $query->result();
			    if($result) {
				if($this->Main_model->reset_pass($email)){
					echo "<p class='alert alert-success'>Please check your email, we have sent you instructions on how to recover your account</p>";
				}else{
					echo "<p class='alert alert-danger'>Could Not Send Email At this Time</p>";
				}
			  } 
			    else { echo "<p class='alert alert-danger'>No record was found for the Email Address Have you registered? </p>";
				}
    		}
	    }


	public function reset() {
		if($this->session->userdata('loggedin')){
       redirect(site_url('dashboard'));
					
        }
		$this->header('Reset Password');
		$data['site_name'] = $this->site_name;
		$this->form_validation->set_rules('code', 'Reset code', 'required|min_length[8]|callback_check_code_exists');
		$this->form_validation->set_rules('password', 'Password', 'trim|required');
		$this->form_validation->set_rules('c_password', 'Repeat Password', 'required|matches[password]');
		if ($this->form_validation->run()) {
			if ($this->Main_model->reset()) {
		$this->session->set_flashdata("msg","Password Changed successfully."); 
			}else {
				$this->session->set_flashdata("msg","Error in Changing password."); 
			}
		}
			$this->load->view('reset', $data);
			$this->load->view('footer');
		}

		public function change_password() {
		$this->header('Reset Password');
		$data['site_name'] = $this->site_name;
		// $this->form_validation->set_rules('code', 'Reset code', 'required|min_length[8]|callback_check_code_exists');
 
		$this->form_validation->set_rules('password2', 'Repeat Password', 'required|matches[password1]');
		if ($this->form_validation->run()) {
			if ($this->core_model->change_password()) {
		$this->session->set_flashdata("msg","Password Changed successfully."); 
			}else {
				$this->session->set_flashdata("msg","Error in Changing password."); 
			}
		}
			$this->load->view('profile', $data);
			$this->footer();
		}

	
	public function resend() {
		$data['site_name'] = $this->site_name;

		if ($this->Main_model->reverify()) {
		$this->session->set_flashdata("msg","Verification Email Resent successfully. <br> Please Allow Upto 30 Minutes before you can request for it to be sent again"); 
			}else {
				$this->session->set_flashdata("error","Error in Resending Verification Email."); 
			}
			   	$this->load->view('header');

			$this->load->view('verify', $data);
		
	   	$this->load->view('footer');

	}


 public function check_code_exists($str){
            $query =  $this->db->get_where('users', array('user_code'=>$str));
		if ($query->result()==NULL){
             $this->form_validation->set_message('check_code_exists', 'The Reset %s you entered is not valid. Please check and try again');
			return FALSE;
			}else
		{
			return TRUE;
		}
    }



}///end classs


?>